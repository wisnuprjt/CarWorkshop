<?php

use App\Http\Controllers\Api\V1\Admin\CarOwnerController;
use App\Http\Controllers\Api\V1\Admin\InvoiceController as AdminInvoiceController;
use App\Http\Controllers\Api\V1\Admin\JobController as AdminJobController;
use App\Http\Controllers\Api\V1\Admin\JobAssignmentController as AdminJobAssignmentController;
use App\Http\Controllers\Api\V1\Admin\MechanicController;
use App\Http\Controllers\Api\V1\Admin\RepairOrderController as AdminRepairOrderController;
use App\Http\Controllers\Api\V1\Admin\ServiceController;
use App\Http\Controllers\Api\V1\Admin\VehicleController as AdminVehicleController;
use App\Http\Controllers\Api\V1\Admin\ComplaintReworkJobController;
use App\Http\Controllers\Api\V1\Auth\AuthController;
use App\Http\Controllers\Api\V1\Mechanic\JobController as MechanicJobController;
use App\Http\Controllers\Api\V1\Mechanic\JobAssignmentController as MechanicJobAssignmentController;
use App\Http\Controllers\Api\V1\Owner\ComplaintController;
use App\Http\Controllers\Api\V1\Owner\InspectionController;
use App\Http\Controllers\Api\V1\Owner\InvoiceController as OwnerInvoiceController;
use App\Http\Controllers\Api\V1\Owner\RepairOrderController as OwnerRepairOrderController;
use App\Http\Controllers\Api\V1\Owner\VehicleController as OwnerVehicleController;
use App\Support\ApiResponse;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->group(function (): void {
    Route::get('/health', fn () => ApiResponse::success('Car Workshop API is running.', ['version' => 'v1']));

    Route::prefix('auth')->controller(AuthController::class)->group(function (): void {
        Route::post('/login', 'login')->middleware('throttle:5,1');
        Route::middleware(['auth:api', 'active'])->group(function (): void {
            Route::post('/logout', 'logout');
            Route::get('/me', 'me');
        });
    });

    Route::middleware(['auth:api', 'active', 'role:admin'])->prefix('admin')->group(function (): void {
        Route::prefix('car-owners')->controller(CarOwnerController::class)->group(function (): void {
            Route::get('/', 'index'); Route::post('/', 'store'); Route::get('/{id}', 'show');
            Route::patch('/{id}', 'update'); Route::patch('/{id}/activate', 'activate'); Route::patch('/{id}/deactivate', 'deactivate');
        });
        Route::prefix('mechanics')->controller(MechanicController::class)->group(function (): void {
            Route::get('/', 'index'); Route::post('/', 'store'); Route::get('/{id}', 'show');
            Route::patch('/{id}', 'update'); Route::patch('/{id}/activate', 'activate'); Route::patch('/{id}/deactivate', 'deactivate');
        });
        Route::prefix('services')->controller(ServiceController::class)->group(function (): void {
            Route::get('/', 'index'); Route::post('/', 'store'); Route::get('/{id}', 'show');
            Route::patch('/{id}', 'update'); Route::delete('/{id}', 'destroy');
            Route::patch('/{id}/activate', 'activate'); Route::patch('/{id}/deactivate', 'deactivate');
        });
        Route::prefix('vehicles')->controller(AdminVehicleController::class)->group(function (): void {
            Route::get('/', 'index'); Route::post('/', 'store'); Route::get('/{id}', 'show'); Route::patch('/{id}', 'update');
        });
        Route::prefix('repair-orders')->controller(AdminRepairOrderController::class)->group(function (): void {
            Route::get('/', 'index'); Route::post('/', 'store'); Route::get('/{id}', 'show'); Route::patch('/{id}', 'update');
            Route::post('/{id}/submit-proposal', 'submitProposal'); Route::post('/{id}/cancel', 'cancel');
            Route::get('/{id}/items', 'items'); Route::post('/{id}/items', 'storeItem');
            Route::patch('/{id}/items/{itemId}', 'updateItem'); Route::delete('/{id}/items/{itemId}', 'destroyItem');
        });
        Route::prefix('jobs')->controller(AdminJobController::class)->group(function (): void {
            Route::get('/', 'index'); Route::get('/{id}', 'show'); Route::get('/{id}/assignments', 'assignments');
            Route::post('/{id}/assignments', [AdminJobAssignmentController::class, 'store']);
        });
        Route::post('/job-assignments/{id}/revoke', [AdminJobAssignmentController::class, 'revoke']);
        Route::prefix('complaints/{id}/rework-jobs')->controller(ComplaintReworkJobController::class)->group(function (): void {
            Route::get('/', 'index'); Route::post('/', 'store');
        });
        Route::prefix('invoices')->controller(AdminInvoiceController::class)->group(function (): void {
            Route::get('/', 'index'); Route::get('/{id}', 'show');
        });
    });

    Route::middleware(['auth:api', 'active', 'role:car_owner'])->prefix('owner')->group(function (): void {
        Route::prefix('vehicles')->controller(OwnerVehicleController::class)->group(function (): void {
            Route::get('/', 'index'); Route::get('/{id}', 'show'); Route::get('/{id}/repair-orders', 'repairOrders');
        });
        Route::prefix('repair-orders')->controller(OwnerRepairOrderController::class)->group(function (): void {
            Route::get('/', 'index'); Route::get('/{id}', 'show'); Route::get('/{id}/proposal', 'proposal');
            Route::post('/{id}/approve', 'approve'); Route::post('/{id}/reject', 'reject');
        });
        Route::prefix('repair-orders/{id}')->controller(InspectionController::class)->group(function (): void {
            Route::get('/inspections', 'index'); Route::post('/inspections', 'store'); Route::get('/complaints', 'complaints');
        });
        Route::prefix('complaints')->controller(ComplaintController::class)->group(function (): void {
            Route::get('/{id}', 'show'); Route::get('/{id}/reviews', 'reviews');
        });
        Route::get('/inspections/{inspectionId}/complaint-reviews', [ComplaintController::class, 'inspectionReviews']);
        Route::prefix('invoices')->controller(OwnerInvoiceController::class)->group(function (): void {
            Route::get('/', 'index'); Route::get('/{id}', 'show');
        });
    });

    Route::middleware(['auth:api', 'active', 'role:mechanic'])->prefix('mechanic')->group(function (): void {
        Route::prefix('jobs')->controller(MechanicJobController::class)->group(function (): void {
            Route::get('/', 'index'); Route::get('/{id}', 'show');
        });
        Route::prefix('job-assignments')->controller(MechanicJobAssignmentController::class)->group(function (): void {
            Route::get('/{id}', 'show'); Route::post('/{id}/start', 'start'); Route::post('/{id}/complete', 'complete');
        });
    });
});
