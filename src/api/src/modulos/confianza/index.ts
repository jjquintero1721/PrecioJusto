import { Module } from '@nestjs/common';
import { ConfianzaServicio } from './confianza.servicio';

@Module({ providers: [ConfianzaServicio], exports: [ConfianzaServicio] })
export class ConfianzaModulo {}

export { ConfianzaServicio, type ContextoAutor } from './confianza.servicio';
