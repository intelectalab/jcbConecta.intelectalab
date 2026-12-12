<?php

// F2-5: datos para pagar la membresía y la publicidad por transferencia (D-6).
// Se muestran en «Mi membresía» y en «Mi publicidad». Pendiente: los datos bancarios de JCB (van en el .env).
return [
    'datos_pago' => env('PAGO_INSTRUCCIONES') ?: null,
];
