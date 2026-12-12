<?php

return [

    // APP-7: notificaciones push (ver App\Services\PushService). FCM_MODO: log, firebase o apagado.
    'fcm' => [
        'modo' => env('FCM_MODO', 'log'),
        'credenciales' => env('FCM_CREDENCIALES'),
    ],

    // F2-6 (P-50, D-19): WhatsApp Business por la Cloud API de Meta.
    // prueba = registra los mensajes como «Simulado» sin enviarlos; meta = envía; apagado = no registra ni envía.
    'whatsapp' => [
        'modo' => env('WHATSAPP_MODO', 'prueba'),
        'token' => env('WHATSAPP_TOKEN'),
        'numero_id' => env('WHATSAPP_NUMERO_ID'),
        'version' => env('WHATSAPP_VERSION', 'v21.0'),
    ],

    /*
    |--------------------------------------------------------------------------
    | Third Party Services
    |--------------------------------------------------------------------------
    |
    | This file is for storing the credentials for third party services such
    | as Resend, Postmark, AWS, and more. This file provides the de facto
    | location for this type of information, allowing packages to have
    | a conventional file to locate the various service credentials.
    |
    */

    'postmark' => [
        'key' => env('POSTMARK_API_KEY'),
    ],

    'resend' => [
        'key' => env('RESEND_API_KEY'),
    ],

    'ses' => [
        'key' => env('AWS_ACCESS_KEY_ID'),
        'secret' => env('AWS_SECRET_ACCESS_KEY'),
        'region' => env('AWS_DEFAULT_REGION', 'us-east-1'),
    ],

    'slack' => [
        'notifications' => [
            'bot_user_oauth_token' => env('SLACK_BOT_USER_OAUTH_TOKEN'),
            'channel' => env('SLACK_BOT_USER_DEFAULT_CHANNEL'),
        ],
    ],

];
