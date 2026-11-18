---
titulo: Política de tratamiento de datos personales
subtitulo: Borrador para la plataforma PrecioJusto (Ley 1581 de 2012 y Decreto 1074 de 2015)
codigo: LEG-01
asignatura: Arquitectura de Software II y Modelos de Calidad
corte: "3"
version: "1.0"
fecha: 2026-11-03
salida: entregables/legal/Politica_Tratamiento_Datos.docx
historial:
  - version: "1.0"
    fecha: 2026-11-03
    descripcion: Borrador inicial alineado con los datos que el sistema realmente trata (versión de política 1.0 aceptada en el registro).
---

> [!IMPORTANTE]
> Borrador académico elaborado por el equipo del proyecto. No ha sido revisado por un abogado y no debe publicarse como política vigente de una organización real sin esa revisión. Los campos entre corchetes se completan cuando exista un responsable legalmente constituido.

# Identificación del responsable {#sec:responsable}

- **Responsable del tratamiento:** [nombre o razón social], equipo del proyecto PrecioJusto, Corporación Universitaria Empresarial Alexander von Humboldt, Armenia (Quindío).
- **Canal de atención:** [correo electrónico de protección de datos] y la opción «Ver mis datos personales» de la cuenta en la plataforma.
- **Versión de la política:** 1.0. Es la versión que la plataforma registra cuando el titular otorga su autorización.

# Marco normativo {#sec:marco}

Esta política aplica la Ley Estatutaria 1581 de 2012, el Capítulo 25 del Título 2 de la Parte 2 del Libro 2 del Decreto Único Reglamentario 1074 de 2015 (que compiló el Decreto 1377 de 2013) y demás normas que las modifiquen. Se aplican los principios de legalidad, finalidad, libertad, veracidad, transparencia, acceso y circulación restringida, seguridad y confidencialidad (artículo 4 de la Ley 1581).

# Datos que se tratan y finalidades {#sec:datos}

PrecioJusto es una plataforma informativa de comparación de precios. Recolecta solo los datos necesarios para cada finalidad (privacidad por diseño, ADR-0018 y ADR-0019).

Tabla: Datos tratados, finalidad y conservación {#tab:datos}

| Titular | Dato | Finalidad | Conservación |
|---|---|---|---|
| Toda persona registrada | Correo electrónico (cifrado con AES-256-GCM) | Identificar la cuenta, iniciar sesión y responder solicitudes | Mientras exista la cuenta |
| Toda persona registrada | Seudónimo | Mostrarlo como autor de aportes; es lo único visible para otros | Mientras exista la cuenta |
| Toda persona registrada | Contraseña (solo su resumen Argon2id) | Autenticación | Mientras exista la cuenta |
| Toda persona registrada | Autorizaciones otorgadas y revocadas, con versión de la política y fecha | Prueba de la autorización (artículo 9 de la Ley 1581) | Mientras exista la cuenta y el término legal de prueba |
| Reportante | Precios registrados, confirmaciones y refutaciones | Construir la comparación de precios | Se conservan sin vínculo con la persona cuando suprime su cuenta |
| Reportante | Prefijo de red (/24 en IPv4 o /48 en IPv6), nunca la dirección completa | Detectar cuentas coordinadas que actúan como una sola fuente | Mientras exista la cuenta |
| Consumidor y reportante | Ubicación del dispositivo | Ordenar por distancia y verificar cercanía en el propio dispositivo | **No se almacena**: se redondea a unos 110 m y se descarta al responder |
| Comercio | Relación con el establecimiento y descripción de la prueba de titularidad | Verificar el reclamo de un establecimiento | La prueba se elimina al verificar o rechazar el reclamo |
| Comercio | Precios oficiales y promociones | Publicarlos en la comparación, identificados como del comercio | Mientras el perfil exista |
| Comercio con plan de pago | Identificador de la fuente de pago, marca y últimos cuatro dígitos de la tarjeta o celular enmascarado; historial de pagos | Cobrar el plan, renovarlo si el comercio lo autoriza y conservar el historial | El número completo de la tarjeta nunca llega a la plataforma; el historial, por el término contable aplicable |
| Quien solicita una corrección sin cuenta | Contacto (correo o teléfono) y descripción | Responder la solicitud | Hasta resolverla |

La plataforma no vende datos, no hace perfilamiento de consumidores y no comparte datos con terceros con fines comerciales. No trata datos sensibles ni datos de niñas, niños y adolescentes; el registro está dirigido a mayores de edad.

# Derechos del titular {#sec:derechos}

Conforme al artículo 8 de la Ley 1581, el titular puede:

1. Conocer, actualizar y rectificar sus datos.
2. Solicitar prueba de la autorización otorgada.
3. Ser informado del uso que se ha dado a sus datos.
4. Presentar quejas ante la Superintendencia de Industria y Comercio, después de agotar el trámite ante el responsable.
5. Revocar la autorización o solicitar la supresión de sus datos cuando no se respeten los principios, derechos y garantías.
6. Acceder en forma gratuita a sus datos.

En la plataforma, «Ver mis datos personales» permite la consulta inmediata y «Eliminar mi cuenta» la supresión: se borran el correo, el seudónimo y las autorizaciones, y los precios aportados se conservan sin ningún vínculo con la persona.

# Procedimientos de consulta y reclamo {#sec:procedimientos}

- **Consultas** (artículo 14): se atienden en un máximo de diez (10) días hábiles desde su recibo. Si no es posible, se informa el motivo y la nueva fecha, que no superará cinco (5) días hábiles adicionales.
- **Reclamos** (artículo 15): para corregir, actualizar o suprimir datos, o por presunto incumplimiento. Deben incluir la identificación del titular, la descripción de los hechos y la dirección de respuesta. Si el reclamo está incompleto, se pide completarlo dentro de los cinco (5) días siguientes. Se atiende en un máximo de quince (15) días hábiles, prorrogables hasta ocho (8) días hábiles más, informando el motivo. Mientras se tramita, el dato se marca «reclamo en trámite».

# Seguridad {#sec:seguridad}

Cifrado del correo en reposo, resumen de contraseñas con Argon2id, tokens de acceso de corta duración, comunicaciones cifradas en el despliegue de producción, registros de auditoría de las decisiones de moderación, limitación de tasa contra abusos y bitácoras sin cadenas de consulta (para no registrar coordenadas). Los datos de tarjetas los procesa la pasarela de pagos; la plataforma solo guarda la referencia de la fuente de pago.

# Transferencias y encargados {#sec:encargados}

No hay transferencias internacionales de datos personales a terceros. La plataforma se aloja en una máquina virtual de Microsoft Azure ubicada en Estados Unidos (región North Central US); el proveedor de infraestructura actúa como encargado del tratamiento, lo que constituye una transmisión internacional de datos que debe ampararse en un contrato que garantice las obligaciones del artículo 18 de la Ley 1581 y del Decreto 1074 de 2015. Lo mismo aplica si se contrata una pasarela de pagos.

# Vigencia {#sec:vigencia}

Esta política rige desde su publicación. Los cambios sustanciales se comunicarán a los titulares y, cuando cambien las finalidades, se pedirá una nueva autorización.

# Referencias {-}

1. Congreso de la República de Colombia. (2012). *Ley Estatutaria 1581 de 2012, por la cual se dictan disposiciones generales para la protección de datos personales*. Diario Oficial 48.587.
2. Presidencia de la República de Colombia. (2015). *Decreto 1074 de 2015, Decreto Único Reglamentario del Sector Comercio, Industria y Turismo*. Diario Oficial 49.523.
3. Superintendencia de Industria y Comercio. *Protección de datos personales*. https://www.sic.gov.co/proteccion-de-datos-personales
