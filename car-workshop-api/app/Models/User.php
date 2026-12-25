<?php

namespace App\Models;

use App\Enums\UserRole;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use PHPOpenSourceSaver\JWTAuth\Contracts\JWTSubject;
use Illuminate\Database\Eloquent\Relations\HasMany;

class User extends Authenticatable implements JWTSubject
{
    use HasFactory, Notifiable;

    protected $fillable = [
        'name',
        'email',
        'password',
        'role',
        'is_active',
        'email_verified_at',
    ];

    protected $hidden = [
        'password',
    ];

    protected $casts = [
        'role' => UserRole::class,
        'is_active' => 'boolean',
        'email_verified_at' => 'datetime',
        'password' => 'hashed',
    ];

    /** JWT subject identifier. */
    public function getJWTIdentifier(): mixed
    {
        return $this->getKey();
    }

    /** Additional JWT claims are intentionally empty; role is read from the database. */
    public function getJWTCustomClaims(): array
    {
        return [];
    }

    public function vehicles(): HasMany
    {
        return $this->hasMany(Vehicle::class, 'owner_id');
    }

    public function createdRepairOrders(): HasMany
    {
        return $this->hasMany(RepairOrder::class, 'created_by_id');
    }

    public function createdJobs(): HasMany
    {
        return $this->hasMany(Job::class, 'created_by_id');
    }

    public function mechanicAssignments(): HasMany
    {
        return $this->hasMany(JobAssignment::class, 'mechanic_id');
    }

    public function assignmentsCreated(): HasMany
    {
        return $this->hasMany(JobAssignment::class, 'assigned_by_id');
    }

    public function assignmentsRevoked(): HasMany
    {
        return $this->hasMany(JobAssignment::class, 'revoked_by_id');
    }

    public function inspectionsPerformed(): HasMany
    {
        return $this->hasMany(Inspection::class, 'inspected_by_id');
    }

    public function complaintsReported(): HasMany
    {
        return $this->hasMany(Complaint::class, 'reported_by_id');
    }

    public function complaintReviewsCreated(): HasMany
    {
        return $this->hasMany(ComplaintInspectionReview::class, 'reviewed_by_id');
    }

    public function repairOrderStatusChanges(): HasMany
    {
        return $this->hasMany(RepairOrderStatusHistory::class, 'changed_by_id');
    }

    public function jobStatusChanges(): HasMany
    {
        return $this->hasMany(JobStatusHistory::class, 'changed_by_id');
    }
}
