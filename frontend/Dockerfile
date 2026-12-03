FROM node:20.19-bookworm-slim AS builder

WORKDIR /app

COPY package.json package-lock.json ./

RUN npm ci

COPY . .
#The `COPY . .` command copies all files and directories from the current directory on the host machine to the working directory (`/app`) in the Docker image. This includes the source code, configuration files, and any other necessary files for building the application.

ARG NEXT_PUBLIC_API_URL
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL

RUN npm run build


FROM node:20.19-bookworm-slim AS runner

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3001
ENV HOSTNAME=0.0.0.0

COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
COPY --from=builder /app/public ./public

USER node

EXPOSE 3001

CMD ["node", "server.js"]

#explain the args and env mean about next_public_api_url?
#The `ARG NEXT_PUBLIC_API_URL` line defines a build-time argument that can be passed to the Docker build command. This allows you to specify the API URL that the Next.js application will use during the build process.

#The `ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL` line sets an environment variable in the Docker container, making the API URL available to the Next.js application at runtime. This is useful for configuring the application to communicate with the backend API.

#what are the env variables NODE_ENV, PORT, and HOSTNAME?
#- `NODE_ENV=production`: This environment variable indicates that the application is running in a production environment, which can enable optimizations and disable development features.
#- `PORT=3001`: This environment variable specifies the port on which the Next.js application will listen for incoming requests.
#- `HOSTNAME=0.0.0.0`: This environment variable specifies the hostname on which the Next.js application will listen for incoming requests.

#whats USER node mean?
#The `USER node` line sets the user for the container to "node", which is a non-root user provided by the Node.js Docker image. This enhances security by preventing the application from running with root privileges.
