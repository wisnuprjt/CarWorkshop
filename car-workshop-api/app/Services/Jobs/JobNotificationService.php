<?php

namespace App\Services\Jobs;

use App\Mail\JobEventMail;
use App\Mail\RepairOrderEventMail;
use App\Models\JobAssignment;
use App\Models\RepairOrder;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Throwable;

class JobNotificationService
{
    public function notifyMechanicAssigned(JobAssignment $assignment): void
    {
        $assignment->loadMissing(['mechanic', 'job.repairOrder']);
        $mechanic = $assignment->mechanic;
        $job = $assignment->job;
        $repairOrder = $job?->repairOrder;

        if (!$mechanic?->email || !$job || !$repairOrder) {
            return;
        }

        $this->sendSafely(
            $mechanic->email,
            'You have been assigned to a workshop Job',
            "You have been assigned to {$job->title} for Repair Order {$repairOrder->code}.",
            $repairOrder->code,
            $job->job_code,
        );
    }

    public function notifyOwnerReadyForInspection(RepairOrder $repairOrder): void
    {
        $repairOrder->loadMissing('vehicle.owner');
        $owner = $repairOrder->vehicle?->owner;

        if (!$owner?->email) {
            return;
        }

        $username = config('mail.mailers.smtp.username');
        $password = config('mail.mailers.smtp.password');
        if (blank($username) || blank($password)) {
            Log::warning('Owner inspection email skipped because SMTP credentials are not configured.', [
                'repair_order_code' => $repairOrder->code,
            ]);
            return;
        }

        try {
            Mail::to($owner->email)->send(new RepairOrderEventMail(
                'Vehicle ready for inspection',
                "All current workshop Jobs are complete. Please inspect your vehicle for Repair Order {$repairOrder->code}.",
                $repairOrder->code,
            ));
        } catch (Throwable $exception) {
            Log::error('Owner inspection notification failed after commit.', [
                'repair_order_code' => $repairOrder->code,
                'exception' => $exception->getMessage(),
            ]);
        }
    }

    private function sendSafely(string $email, string $subject, string $message, string $roCode, string $jobCode): void
    {
        $username = config('mail.mailers.smtp.username');
        $password = config('mail.mailers.smtp.password');

        if (blank($username) || blank($password)) {
            Log::warning('Mechanic assignment email skipped because SMTP credentials are not configured.', [
                'recipient' => $email,
                'repair_order_code' => $roCode,
                'job_code' => $jobCode,
            ]);
            return;
        }

        try {
            Mail::to($email)->send(new JobEventMail($subject, $message, $roCode, $jobCode));
        } catch (Throwable $exception) {
            Log::error('Mechanic assignment notification failed after commit.', [
                'recipient' => $email,
                'job_code' => $jobCode,
                'exception' => $exception->getMessage(),
            ]);
        }
    }
}
