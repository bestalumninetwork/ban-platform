# The platform as a container for Google Cloud Run (docs/test-environment.md).
# It holds none of our settings or keys: every variable of .env.example is
# given when the container starts, NEXT_PUBLIC_ ones included. So the image
# tried on the test environment is the one that can go live. Next.js puts keys
# of its own in each build, so the image store stays private.

FROM node:22-slim AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY package.json package-lock.json ./
# No install scripts: the build needs none of them.
RUN npm ci --ignore-scripts
COPY . .
RUN BUILD_CONTAINER=1 npm run build

FROM node:22-slim
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0 PORT=8080
# Stop at the start if a setting is missing (instrumentation.ts).
ENV CHECK_SETTINGS=1
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --from=build --chown=node:node /app/public ./public
USER node
EXPOSE 8080
# node runs directly, so it gets the stop signal from Cloud Run and sends the
# emails still waiting in after() before it exits.
CMD ["node", "server.js"]
