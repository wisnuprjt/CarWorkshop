<?php

namespace Tests\Unit\Services;

use App\Enums\RepairOrderStatus;
use App\Exceptions\BusinessConflictException;
use App\Models\Service;
use App\Models\User;
use App\Services\Invoices\InvoiceIssuanceService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Concerns\BuildsWorkshopScenarios;
use Tests\TestCase;

/** BR-14: one Invoice per Repair Order, billed from the approved price snapshots. */
class InvoiceIssuanceServiceTest extends TestCase
{
    use BuildsWorkshopScenarios;
    use RefreshDatabase;

    public function test_bills_price_snapshots_even_after_master_price_changes(): void
    {
        $repairOrder = $this->repairOrderFor(User::factory()->carOwner()->create(), RepairOrderStatus::COMPLETED, 2);
        $repairOrder->repairItems()->first()->update(['quantity' => 3, 'subtotal' => '300000.00']);

        // Raising master prices later must not change what the customer approved.
        Service::query()->update(['price' => '999999.00']);

        $invoice = app(InvoiceIssuanceService::class)->issueForRepairOrder($repairOrder);

        $this->assertSame('400000.00', (string) $invoice->total);
        $this->assertSame('400000.00', (string) $invoice->subtotal);
        $this->assertSame('issued', $invoice->status->value);
        $this->assertCount(2, $invoice->items);
        $this->assertSame('300000.00', (string) $invoice->items->first()->line_total);
        $this->assertSame('100000.00', (string) $invoice->items->first()->unit_price);
    }

    public function test_refuses_to_issue_a_second_invoice(): void
    {
        $repairOrder = $this->repairOrderFor(User::factory()->carOwner()->create(), RepairOrderStatus::COMPLETED);
        $service = app(InvoiceIssuanceService::class);
        $service->issueForRepairOrder($repairOrder);

        $this->expectException(BusinessConflictException::class);
        $service->issueForRepairOrder($repairOrder);
    }

    public function test_refuses_to_invoice_an_order_without_repair_items(): void
    {
        $repairOrder = $this->repairOrderFor(User::factory()->carOwner()->create(), RepairOrderStatus::COMPLETED, 0);

        $this->expectException(BusinessConflictException::class);
        app(InvoiceIssuanceService::class)->issueForRepairOrder($repairOrder);
    }
}
