import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Request } from 'express';

@Injectable()
export class CsrfGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {

    const request = context.switchToHttp().getRequest<Request>();
    
    const allowedOrigin = process.env.FRONTEND_ORIGIN?.replace(/\/$/, '');
    const origin = request.headers.origin?.replace(/\/$/, '');

    
    if (!allowedOrigin) {
      throw new Error('FRONTEND_ORIGIN is not configured');
    }

    // Only enforce strict origin matching if the Origin header is actually present.
    if (!origin){
      throw new ForbiddenException('Missing origin.');
    }
      
    if(origin !== allowedOrigin) {
      throw new ForbiddenException(`Invalid request origin: ${origin}`);
    }

    return true;
  }
}