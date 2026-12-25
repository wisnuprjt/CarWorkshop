<?php

namespace App\Services\RepairOrders;

use App\Enums\UserRole;
use App\Mail\RepairOrderEventMail;
use App\Models\RepairOrder;
use App\Models\User;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Throwable;

class RepairOrderNotificationService
{
    public function notifyOwnerProposal(RepairOrder $repairOrder): void
    {
        $repairOrder->loadMissing('vehicle.owner');
        $owner = $repairOrder->vehicle?->owner;

        if ($owner?->email) {
            $this->sendSafely(
                $owner->email,
                'Service proposal submitted',
                "A service proposal is ready for your review for vehicle {$repairOrder->vehicle->license_plate}.",
                $repairOrder->code,
            );
        }
    }

    public function notifyAdminsDecision(RepairOrder $repairOrder, string $decision): void
    {
        $emails = User::query()
            ->where('role', UserRole::ADMIN->value)
            ->where('is_active', true)
            ->pluck('email');

        foreach ($emails as $email) {
            $this->sendSafely(
                $email,
                'Customer ' . $decision . ' the service proposal',
                "The customer has {$decision} the service proposal for Repair Order {$repairOrder->code}.",
                $repairOrder->code,
            );
        }
    }

    private function sendSafely(string $email, string $subject, string $message, string $code): void
    {
        $username = config('mail.mailers.smtp.username');
        $password = config('mail.mailers.smtp.password');

        if (blank($username) || blank($password)) {
            Log::warning('Repair Order email skipped because SMTP credentials are not configured.', [
                'recipient' => $email,
                'repair_order_code' => $code,
                'subject' => $subject,
            ]);
            return;
        }

        try {
            Mail::to($email)->send(new RepairOrderEventMail($subject, $message, $code));
        } catch (Throwable $exception) {
            Log::error('Repair Order notification email failed after database commit.', [
                'recipient' => $email,
                'repair_order_code' => $code,
                'exception' => $exception->getMessage(),
            ]);
        }
    }
}
