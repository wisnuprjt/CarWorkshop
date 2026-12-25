<?php

namespace Tests\Feature\Database;

use App\Models\Invoice;
use App\Models\Job;
use App\Models\RepairOrder;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/** The demo seed covers every main workflow stage and is safe to run more than once. */
class DatabaseSeederTest extends TestCase
{
    use RefreshDatabase;

    public function test_seed_produces_one_repair_order_per_workflow_stage(): void
    {
        $this->seed(DatabaseSeeder::class);

        $statuses = RepairOrder::query()->orderBy('code')->pluck('status', 'code')->map->value->all();

        $this->assertSame([
            'RO-2026-00001' => 'pending_diagnosis',
            'RO-2026-00002' => 'awaiting_approval',
            'RO-2026-00003' => 'completed',
            'RO-2026-00004' => 'rework_required',
            'RO-2026-00005' => 'in_progress',
            'RO-2026-00006' => 'ready_for_inspection',
        ], $statuses);

        $completed = RepairOrder::query()->where('code', 'RO-2026-00003')->firstOrFail();
        $invoice = Invoice::query()->where('repair_order_id', $completed->id)->firstOrFail();
        $this->assertSame('1450000.00', (string) $invoice->total); // Brake Inspection 250k + Battery 1.2M; rework not billed.
        $this->assertSame(1, Job::query()->where('repair_order_id', $completed->id)->where('job_type', 'rework')->count());

        $inProgress = RepairOrder::query()->where('code', 'RO-2026-00005')->firstOrFail();
        $this->assertSame(['assigned', 'in_progress'], Job::query()->where('repair_order_id', $inProgress->id)
            ->orderBy('status')->pluck('status')->map->value->all());
    }

    public function test_seeding_twice_does_not_duplicate_data(): void
    {
        $this->seed(DatabaseSeeder::class);
        $counts = $this->tableCounts();

        $this->seed(DatabaseSeeder::class);

        $this->assertSame($counts, $this->tableCounts());
    }

    /** @return array<string, int> */
    private function tableCounts(): array
    {
        $tables = ['users', 'vehicles', 'services', 'repair_orders', 'repair_items', 'jobs', 'job_assignments',
            'inspections', 'complaints', 'complaint_inspection_reviews', 'invoices', 'invoice_items',
            'repair_order_status_histories', 'job_status_histories'];

        return collect($tables)->mapWithKeys(fn (string $table) => [$table => \DB::table($table)->count()])->all();
    }
}
