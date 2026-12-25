<?php

namespace App\Http\Controllers\Api\V1\Owner;

use App\Http\Controllers\Controller;
use App\Http\Resources\Api\V1\ComplaintInspectionReviewResource;
use App\Http\Resources\Api\V1\ComplaintResource;
use App\Models\Complaint;
use App\Models\Inspection;
use App\Services\Inspections\InspectionService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Gate;

class ComplaintController extends Controller
{
    public function __construct(private readonly InspectionService $service) {}

    public function show(int $id): JsonResponse
    {
        $complaint = $this->service->findComplaintForOwner($id, (int) request()->user()->id);
        Gate::authorize('view', $complaint);
        return ApiResponse::success('Complaint retrieved successfully.', (new ComplaintResource($complaint))->resolve());
    }

    public function reviews(int $id): JsonResponse
    {
        $complaint = $this->service->findComplaintForOwner($id, (int) request()->user()->id);
        Gate::authorize('view', $complaint);
        $rows = $this->service->reviewsForComplaint($complaint->id);
        return ApiResponse::success('Complaint review history retrieved successfully.', ComplaintInspectionReviewResource::collection($rows)->resolve());
    }

    public function inspectionReviews(int $inspectionId): JsonResponse
    {
        $rows = $this->service->reviewsForInspection($inspectionId, (int) request()->user()->id);
        return ApiResponse::success('Inspection complaint reviews retrieved successfully.', ComplaintInspectionReviewResource::collection($rows)->resolve());
    }
}
