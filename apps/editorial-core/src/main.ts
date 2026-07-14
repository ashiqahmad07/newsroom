import "reflect-metadata";
import { ValidationPipe } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module";
import type { Env } from "./common/config/env.schema";
import { initTelemetry } from "./common/telemetry/telemetry";

async function bootstrap(): Promise<void> {
  initTelemetry("editorial-core");
  const app = await NestFactory.create(AppModule, {
    logger: ["error", "warn", "log"],
  });

  const config = app.get(ConfigService<Env, true>);
  const corsOrigins = config
    .get("CORS_ORIGINS", { infer: true })
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean);

  app.enableCors({ origin: corsOrigins, credentials: true });
  app.setGlobalPrefix("api/v1");
  app.enableShutdownHooks();
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  const port = config.get("PORT", { infer: true });
  await app.listen(port);
  console.log(`editorial-core listening on :${port}/api/v1`);
}

bootstrap().catch((err) => {
  console.error(err);
  process.exit(1);
});
