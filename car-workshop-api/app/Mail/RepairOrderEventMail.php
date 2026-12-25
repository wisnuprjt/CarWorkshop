<?php

namespace App\Mail;

use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class RepairOrderEventMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(
        public readonly string $eventTitle,
        public readonly string $messageText,
        public readonly string $repairOrderCode,
    ) {
    }

    public function envelope(): Envelope
    {
        return new Envelope(subject: $this->eventTitle . ' — ' . $this->repairOrderCode);
    }

    public function content(): Content
    {
        return new Content(view: 'emails.repair-order-event');
    }
}
