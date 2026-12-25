<?php

namespace App\Services\Inspections;

use App\Enums\InspectionResult;
use App\Enums\UserRole;
use App\Mail\RepairOrderEventMail;
use App\Models\Inspection;
use App\Models\Invoice;
use App\Models\User;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Throwable;

/**
 * Emails sent after an inspection transaction has committed.
 *
 * Called outside the transaction on purpose: an SMTP failure is logged and must
 * never roll back a recorded inspection, a completed Repair Order or an issued
 * Invoice.
 */
class InspectionNotificationService
{
    public function sendAfterInspection(Inspection $inspection, ?Invoice $invoice): void
    {
        $inspection->loadMissing('repairOrder.vehicle.owner');
        $repairOrder = $inspection->repairOrder;
        $owner = $repairOrder?->vehicle?->owner;

        if ($repairOrder === null) {
            return;
        }

        if ($invoice !== null) {
            if ($owner?->email) {
                $this->sendSafely(
                    $owner->email,
                    'Invoice issued',
                    "Thank you for inspecting your vehicle {$repairOrder->vehicle->license_plate}. "
                        . "Invoice {$invoice->invoice_number} has been issued with a total of Rp {$invoice->total}.",
                    $repairOrder->code,
                );
            }

            return;
        }

        if ($inspection->result === InspectionResult::NOT_SATISFIED) {
            if ($owner?->email) {
                $this->sendSafely(
                    $owner->email,
                    'Inspection recorded — rework required',
                    'Your complaints have been recorded. The workshop will perform rework and notify you when the vehicle is ready for re-inspection.',
                    $repairOrder->code,
                );
            }

            $adminEmails = User::query()
                ->where('role', UserRole::ADMIN->value)
                ->where('is_active', true)
                ->pluck('email');

            foreach ($adminEmails as $email) {
                $this->sendSafely(
                    $email,
                    'Customer requested rework',
                    "The customer was not satisfied during inspection of Repair Order {$repairOrder->code}. Please create Rework Jobs for the open or unresolved Complaints.",
                    $repairOrder->code,
                );
            }
        }
    }

    private function sendSafely(string $email, string $subject, string $message, string $repairOrderCode): void
    {
        $username = config('mail.mailers.smtp.username');
        $password = config('mail.mailers.smtp.password');

        if (blank($username) || blank($password)) {
            Log::warning('Inspection email skipped because SMTP credentials are not configured.', [
                'recipient' => $email,
                'repair_order_code' => $repairOrderCode,
                'subject' => $subject,
            ]);
            return;
        }

        try {
            Mail::to($email)->send(new RepairOrderEventMail($subject, $message, $repairOrderCode));
        } catch (Throwable $exception) {
            Log::error('Inspection notification email failed after database commit.', [
                'recipient' => $email,
                'repair_order_code' => $repairOrderCode,
                'exception' => $exception->getMessage(),
            ]);
        }
    }
}
