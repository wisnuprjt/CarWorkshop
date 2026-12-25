<?php

use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| API Routes — Car Workshop Management System
|--------------------------------------------------------------------------
|
| Laravel automatically applies the /api prefix and API middleware group
| to this file. Keep API versioning under the /v1 prefix.
|
*/

Route::prefix('v1')->group(function (): void {
    Route::get('/health', function () {
        return response()->json([
            'success' => true,
            'message' => 'Car Workshop API is running.',
            'data' => [
                'version' => 'v1',
            ],
        ]);
    });
});
