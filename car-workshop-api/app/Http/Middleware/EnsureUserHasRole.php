<?php

namespace App\Http\Middleware;

use App\Enums\UserRole;
use App\Support\ApiResponse;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureUserHasRole
{
    public function handle(Request $request, Closure $next, string ...$allowedRoles): Response
    {
        $user = $request->user('api');

        if ($user === null) {
            return ApiResponse::error('Unauthenticated.', 401);
        }

        $role = $user->role instanceof UserRole
            ? $user->role->value
            : (string) $user->role;

        if (!in_array($role, $allowedRoles, true)) {
            return ApiResponse::error('You are not authorized to perform this action.', 403);
        }

        return $next($request);
    }
}
