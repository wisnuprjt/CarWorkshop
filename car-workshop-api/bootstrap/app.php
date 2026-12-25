<?php

use App\Exceptions\BusinessConflictException;
use App\Support\ApiResponse;
use Illuminate\Auth\AuthenticationException;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;
use Symfony\Component\HttpFoundation\Response;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        // API-only app: unauthenticated requests get the 401 JSON envelope, never a redirect to a non-existent login route.
        $middleware->redirectGuestsTo(fn () => null);
        $middleware->alias([
            'role' => \App\Http\Middleware\EnsureUserHasRole::class,
            'active' => \App\Http\Middleware\EnsureUserIsActive::class,
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        // Business state conflicts are expected outcomes (409), not application errors.
        $exceptions->dontReport(BusinessConflictException::class);

        $isApi = fn (Request $request): bool => $request->is('api/*');
        $exceptions->shouldRenderJsonWhen(fn (Request $request) => $isApi($request) || $request->expectsJson());

        // Every API error uses the contract envelope (api-contract-business-rules.md §3)
        // and never exposes model class names, file paths or stack traces.
        $exceptions->render(function (BusinessConflictException $exception, Request $request) use ($isApi) {
            return $isApi($request)
                ? ApiResponse::error('Invalid state transition', 409, ['status' => [$exception->getMessage()]])
                : null;
        });

        $exceptions->render(function (ValidationException $exception, Request $request) use ($isApi) {
            return $isApi($request) ? ApiResponse::error('Validation failed', 422, $exception->errors()) : null;
        });

        $exceptions->render(function (AuthenticationException $exception, Request $request) use ($isApi) {
            return $isApi($request) ? ApiResponse::error('Unauthenticated', 401) : null;
        });

        // AuthorizationException (Gate/Policy) arrives here already converted to AccessDeniedHttpException.
        $exceptions->render(function (AccessDeniedHttpException $exception, Request $request) use ($isApi) {
            return $isApi($request) ? ApiResponse::error('You are not authorized to perform this action.', 403) : null;
        });

        // ModelNotFoundException arrives here already converted to NotFoundHttpException.
        // A uniform message also hides whether an ID exists but belongs to someone else.
        $exceptions->render(function (NotFoundHttpException $exception, Request $request) use ($isApi) {
            return $isApi($request) ? ApiResponse::error('Resource not found', 404) : null;
        });

        // Remaining HTTP errors, e.g. 405 Method Not Allowed and 429 Too Many Requests.
        $exceptions->render(function (HttpExceptionInterface $exception, Request $request) use ($isApi) {
            if (!$isApi($request)) {
                return null;
            }

            $status = $exception->getStatusCode();
            $message = $status === 429
                ? 'Too many requests. Please try again later.'
                : (Response::$statusTexts[$status] ?? 'HTTP error');

            return ApiResponse::error($message, $status)->withHeaders($exception->getHeaders());
        });

        // Unexpected errors: generic 500 in production. With APP_DEBUG=true Laravel's
        // detailed output is kept for local debugging; the full error is always logged.
        $exceptions->render(function (Throwable $exception, Request $request) use ($isApi) {
            return $isApi($request) && !config('app.debug')
                ? ApiResponse::error('An unexpected error occurred.', 500)
                : null;
        });
    })->create();
