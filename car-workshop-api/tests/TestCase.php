<?php

namespace Tests;

use App\Models\User;
use Illuminate\Foundation\Testing\TestCase as BaseTestCase;
use PHPOpenSourceSaver\JWTAuth\Facades\JWTAuth;

abstract class TestCase extends BaseTestCase
{
    /** Authenticate the following requests with a freshly issued JWT for the given user. */
    protected function actingAsJwt(User $user): static
    {
        return $this->withJwtToken(JWTAuth::fromUser($user));
    }

    /**
     * Send the given JWT with the following requests.
     *
     * The application instance lives across all requests of one test, so the
     * cached guard user and the token parsed by the JWT singletons must be reset;
     * otherwise a later request would still be authenticated as the previous user.
     */
    protected function withJwtToken(string $token): static
    {
        $this->app['auth']->forgetGuards();
        $this->app['tymon.jwt']->unsetToken();
        $this->app['tymon.jwt.auth']->unsetToken();

        return $this->withHeader('Authorization', 'Bearer ' . $token);
    }
}
