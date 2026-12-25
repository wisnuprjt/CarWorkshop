<?php

namespace App\Services\Invoices;

use App\Enums\InvoiceStatus;
use App\Exceptions\BusinessConflictException;
use App\Models\Invoice;
use App\Models\RepairOrder;
use App\Support\Money;
use Illuminate\Support\Str;

/**
 * Issues the single Invoice of a completed Repair Order (BR-14).
 *
 * Must be called inside the database transaction that completes the Repair
 * Order, with the Repair Order row already locked, so the Invoice, its items
 * and the completion commit or roll back together.
 */
class InvoiceIssuanceService
{
    public function issueForRepairOrder(RepairOrder $repairOrder): Invoice
    {
        // Application-level guard; UNIQUE(invoices.repair_order_id) is the final guard.
        if (Invoice::query()->where('repair_order_id', $repairOrder->id)->lockForUpdate()->exists()) {
            throw new BusinessConflictException('An Invoice has already been issued for this Repair Order.');
        }

        // Only the approved proposal is billed; rework is not charged in API v1.
        $repairItems = $repairOrder->repairItems()->orderBy('id')->get();
        if ($repairItems->isEmpty()) {
            throw new BusinessConflictException('A Repair Order without approved Repair Items cannot be invoiced.');
        }

        $lines = $repairItems->map(function ($item): array {
            // Recalculate from the price snapshot instead of trusting the stored subtotal.
            $lineTotalCents = Money::toCents((string) $item->unit_price_snapshot) * (int) $item->quantity;

            return [
                'repair_item_id' => $item->id,
                'description_snapshot' => $item->service_name_snapshot,
                'quantity' => (int) $item->quantity,
                'unit_price' => (string) $item->unit_price_snapshot,
                'line_total_cents' => $lineTotalCents,
            ];
        });

        $totalCents = $lines->sum('line_total_cents');

        $invoice = Invoice::create([
            'repair_order_id' => $repairOrder->id,
            'invoice_number' => $this->generateInvoiceNumber(),
            'subtotal' => Money::fromCents($totalCents),
            'total' => Money::fromCents($totalCents),
            'status' => InvoiceStatus::ISSUED,
            'issued_at' => now(),
        ]);

        foreach ($lines as $line) {
            $invoice->items()->create([
                'repair_item_id' => $line['repair_item_id'],
                'description_snapshot' => $line['description_snapshot'],
                'quantity' => $line['quantity'],
                'unit_price' => $line['unit_price'],
                'line_total' => Money::fromCents($line['line_total_cents']),
            ]);
        }

        return $invoice->load('items');
    }

    private function generateInvoiceNumber(): string
    {
        do {
            $number = 'INV-' . now()->format('Y') . '-' . Str::upper(Str::random(10));
        } while (Invoice::query()->where('invoice_number', $number)->exists());

        return $number;
    }
}
