import { Injectable, LoggerService, LogLevel } from '@nestjs/common';

@Injectable()
export class MyLoggerService implements LoggerService {
 

  log(message: string) {
  console.log(JSON.stringify({ 
    level: 'log', 
    message, 
    timestamp: new Date().toISOString() }));
  }
  
  error(message: string, trace?: string) {
  console.error(JSON.stringify({ 
    level: 'error', 
    message, 
    trace, 
    timestamp: new Date().toISOString() }));
  }
  warn(message: string) {
    console.error(JSON.stringify({ 
    level: 'warn', 
    message, 
    timestamp: new Date().toISOString() }));
  }

  debug?(message: string) {
   console.error(JSON.stringify({ 
    level: 'debug', 
    message, 
    timestamp: new Date().toISOString() }));
  }

  verbose?(message: string) {
    console.error(JSON.stringify({ 
    level: 'verbose', 
    message, 
    timestamp: new Date().toISOString() }));
  }
}
