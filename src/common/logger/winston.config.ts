import { WinstonModule } from 'nest-winston';
import { format, transports } from 'winston';

const { combine, timestamp, errors, json, colorize, simple } = format;

export const createWinstonLogger = (nodeEnv: string) => {
  const isProduction = nodeEnv === 'production';

  return WinstonModule.createLogger({
    level: isProduction ? 'info' : 'debug',
    format: combine(
      timestamp({ format: 'YYYY-MM-DD HH:mm:ss.SSS' }),
      errors({ stack: true }),
      isProduction ? json() : combine(colorize(), simple()),
    ),
    transports: [
      new transports.Console(),
      ...(isProduction
        ? [
            new transports.File({
              filename: 'logs/error.log',
              level: 'error',
              maxsize: 10 * 1024 * 1024,
              maxFiles: 5,
            }),
            new transports.File({
              filename: 'logs/combined.log',
              maxsize: 20 * 1024 * 1024,
              maxFiles: 10,
            }),
          ]
        : []),
    ],
  });
};
