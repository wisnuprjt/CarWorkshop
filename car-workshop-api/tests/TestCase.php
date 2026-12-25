<?php

namespace Tests;

use App\Models\User;
use Illuminate\Foundation\Testing\TestCase as BaseTestCase;
use PHPOpenSourceSaver\JWTAuth\Facades\JWTAuth;

abstract class TestCase extends BaseTestCase
{
    /**
     * Authenticate the following requests with a real JWT for the given user.
     *
     * The application instance lives across all requests of one test, so the
     * cached guard user and the token parsed by the JWT singletons must be reset;
     * otherwise a later request would still be authenticated as the previous user.
     */
    protected function actingAsJwt(User $user): static
    {
        $this->app['auth']->forgetGuards();
        $this->app['tymon.jwt']->unsetToken();
        $this->app['tymon.jwt.auth']->unsetToken();

        return $this->withHeader('Authorization', 'Bearer ' . JWTAuth::fromUser($user));
    }
}
