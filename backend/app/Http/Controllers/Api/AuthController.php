<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;

class AuthController extends Controller
{
    public function login(Request $request): JsonResponse
    {
        $credentials = $request->validate([
            'identifier' => ['required', 'string'],
            'password' => ['required', 'string'],
        ]);

        $identifier = trim($credentials['identifier']);

        $user = User::query()
            ->where('phone', $identifier)
            ->orWhere('email', $identifier)
            ->first();

        if (! $user || ! Hash::check($credentials['password'], $user->password)) {
            return response()->json([
                'message' => 'Nomor HP/Email atau kata sandi tidak sesuai.',
            ], 422);
        }

        $token = $user->createToken('sim-santri-pwa')->plainTextToken;

        return response()->json([
            'message' => 'Berhasil masuk.',
            'token' => $token,
            'user' => $this->formatUserPayload($user),
        ]);
    }

    public function me(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        return response()->json([
            'user' => $this->formatUserPayload($user),
        ]);
    }

    public function logout(Request $request): JsonResponse
    {
        $request->user()?->currentAccessToken()?->delete();

        return response()->json([
            'message' => 'Sesi telah diakhiri dengan aman.',
        ]);
    }

    private function formatUserPayload(User $user): User
    {
        $relations = ['kantinTenant'];

        if ($user->role === User::ROLE_WALI) {
            $relations['santris'] = function ($q) {
                $q->with(['kelas', 'kamar', 'wallet'])->orderBy('nama_lengkap');
            };
        }

        return $user->load($relations);
    }
}
