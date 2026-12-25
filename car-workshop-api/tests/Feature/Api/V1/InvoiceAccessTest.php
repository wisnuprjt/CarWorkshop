<?php

namespace Tests\Feature\Api\V1;

use App\Enums\RepairOrderStatus;
use App\Models\Invoice;
use App\Models\User;
use App\Services\Invoices\InvoiceIssuanceService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Concerns\BuildsWorkshopScenarios;
use Tests\TestCase;

/** Invoice read access: Admin sees all, a Car Owner only their own, Mechanics none. */
class InvoiceAccessTest extends TestCase
{
    use BuildsWorkshopScenarios;
    use RefreshDatabase;

    private User $owner;
    private Invoice $invoice;

    protected function setUp(): void
    {
        parent::setUp();
        $this->owner = User::factory()->carOwner()->create();
        $repairOrder = $this->repairOrderFor($this->owner, RepairOrderStatus::COMPLETED, 2);
        $this->invoice = app(InvoiceIssuanceService::class)->issueForRepairOrder($repairOrder);
    }

    public function test_owner_sees_only_their_own_invoices(): void
    {
        $this->actingAsJwt($this->owner)->getJson('/api/v1/owner/invoices')
            ->assertOk()->assertJsonPath('meta.total', 1);
        $this->actingAsJwt($this->owner)->getJson("/api/v1/owner/invoices/{$this->invoice->id}")
            ->assertOk()
            ->assertJsonPath('data.total', '200000.00')
            ->assertJsonCount(2, 'data.items');

        $otherOwner = User::factory()->carOwner()->create();
        $this->actingAsJwt($otherOwner)->getJson('/api/v1/owner/invoices')->assertOk()->assertJsonPath('meta.total', 0);
        $this->actingAsJwt($otherOwner)->getJson("/api/v1/owner/invoices/{$this->invoice->id}")->assertNotFound();
    }

    public function test_admin_sees_all_invoices_and_mechanic_is_forbidden(): void
    {
        $this->actingAsJwt(User::factory()->admin()->create())
            ->getJson("/api/v1/admin/invoices/{$this->invoice->id}")
            ->assertOk()
            ->assertJsonPath('data.invoice_number', $this->invoice->invoice_number);

        $this->actingAsJwt(User::factory()->mechanic()->create())->getJson('/api/v1/admin/invoices')->assertForbidden();
        $this->actingAsJwt(User::factory()->mechanic()->create())->getJson('/api/v1/owner/invoices')->assertForbidden();
    }
}
