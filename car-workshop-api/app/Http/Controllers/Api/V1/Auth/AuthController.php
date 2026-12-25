<?php

namespace App\Http\Controllers\Api\V1\Auth;

use App\Http\Controllers\Controller;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Validator;

class AuthController extends Controller
{
    public function login(Request $request): JsonResponse
    {
        $validator = Validator::make($request->all(), [
            'email' => ['required', 'email'],
            'password' => ['required', 'string'],
        ]);

        if ($validator->fails()) {
            return ApiResponse::error('Validation failed', 422, $validator->errors()->toArray());
        }

        $credentials = $validator->validated();
        $token = Auth::guard('api')->attempt($credentials);

        if (!$token) {
            return ApiResponse::error('Invalid email or password.', 401);
        }

        $user = Auth::guard('api')->user();

        // Do not allow an inactive account to retain the token just issued by attempt().
        if ($user === null || !$user->is_active) {
            Auth::guard('api')->logout(true);

            return ApiResponse::error('This account is inactive.', 403);
        }

        $ttlMinutes = (int) config('jwt.ttl', 1440);

        return ApiResponse::success('Login successful.', [
            'access_token' => $token,
            'token_type' => 'Bearer',
            'expires_in' => $ttlMinutes * 60,
            'user' => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'role' => $user->role instanceof \BackedEnum ? $user->role->value : $user->role,
            ],
        ]);
    }

    public function me(Request $request): JsonResponse
    {
        $user = $request->user('api');

        return ApiResponse::success('Authenticated user retrieved successfully.', [
            'id' => $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'role' => $user->role instanceof \BackedEnum ? $user->role->value : $user->role,
            'is_active' => (bool) $user->is_active,
        ]);
    }

    public function logout(): JsonResponse
    {
        Auth::guard('api')->logout();

        return ApiResponse::success('Successfully logged out.');
    }
}
