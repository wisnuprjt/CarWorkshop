<?php

namespace App\Mail;

use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class JobEventMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(
        public readonly string $eventTitle,
        public readonly string $messageText,
        public readonly string $repairOrderCode,
        public readonly string $jobCode,
    ) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: $this->eventTitle . ' — ' . $this->jobCode);
    }

    public function content(): Content
    {
        return new Content(view: 'emails.job-event');
    }
}
