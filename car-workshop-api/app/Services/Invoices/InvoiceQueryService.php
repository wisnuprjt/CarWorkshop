<?php

namespace App\Services\Invoices;

use App\Models\Invoice;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Pagination\LengthAwarePaginator;

class InvoiceQueryService
{
    public function paginateForAdmin(array $filters): LengthAwarePaginator
    {
        $query = Invoice::query()->with([
            'repairOrder.vehicle.owner:id,name,email',
            'items',
        ]);

        if (!empty($filters['status'])) {
            $query->where('status', $filters['status']);
        }
        if (!empty($filters['owner_id'])) {
            $query->whereHas('repairOrder.vehicle', fn (Builder $vehicle) => $vehicle->where('owner_id', $filters['owner_id']));
        }

        return $query->orderByDesc('issued_at')->paginate(min((int) ($filters['per_page'] ?? 10), 100));
    }

    public function findForAdmin(int $invoiceId): Invoice
    {
        return Invoice::query()->with(['repairOrder.vehicle.owner', 'items.repairItem'])->findOrFail($invoiceId);
    }

    public function paginateForOwner(int $ownerId, array $filters): LengthAwarePaginator
    {
        return Invoice::query()
            ->whereHas('repairOrder.vehicle', fn (Builder $vehicle) => $vehicle->where('owner_id', $ownerId))
            ->with(['repairOrder.vehicle', 'items'])
            ->orderByDesc('issued_at')
            ->paginate(min((int) ($filters['per_page'] ?? 10), 100));
    }

    public function findForOwner(int $invoiceId, int $ownerId): Invoice
    {
        return Invoice::query()
            ->whereHas('repairOrder.vehicle', fn (Builder $vehicle) => $vehicle->where('owner_id', $ownerId))
            ->with(['repairOrder.vehicle', 'items.repairItem'])
            ->findOrFail($invoiceId);
    }
}
