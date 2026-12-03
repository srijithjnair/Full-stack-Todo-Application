# Build TypeScript and generate Prisma Client, then copy only runtime artifacts.
FROM node:20.19-bookworm-slim AS builder

WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends openssl && rm -rf /var/lib/apt/lists/*

COPY package.json package-lock.json ./

#Installs dependencies, copies the Prisma schema and TypeScript source, generates the Prisma client, and compiles the application with npm run build.

RUN npm ci

COPY prisma ./prisma
COPY tsconfig.json ./
COPY src ./src

RUN npx prisma generate
RUN npm run build


FROM node:20.19-bookworm-slim AS runtime

WORKDIR /app

ENV NODE_ENV=production

RUN apt-get update && apt-get install -y --no-install-recommends openssl && rm -rf /var/lib/apt/lists/*

COPY package.json package-lock.json ./
RUN npm ci --omit=dev

COPY --from=builder /app/dist ./dist
COPY --from=builder /app/node_modules/.prisma ./node_modules/.prisma

EXPOSE 3000

USER node

CMD ["node", "dist/main.js"]

#why bookworn-slim specific?
#The `bookworm-slim` variant of the Node.js Docker image is based on Debian Bookworm, which is a stable and lightweight Linux distribution. The "slim" version is optimized to reduce the image size by excluding unnecessary packages, making it more efficient for production use.

#what's run?
#`RUN` executes commands in the Dockerfile during the build process.

# what's ci and why? 
#`npm ci` installs dependencies from the `package-lock.json` file, ensuring consistent versions.

#What's env given here?
#`ENV` sets environment variables for the Docker container.

#ci --omit=dev?
#`--omit=dev` excludes development dependencies from installation, such as testing frameworks, reducing image size.

#why node modules from device, instead install it again?
#Copying node_modules from the builder stage avoids reinstalling dependencies, saving time during the build process.

#what expose 3000 mean?
#`EXPOSE` declares the port that the container will listen on.

#what cmd ["node", "dist/main.js"] do?
#This command runs the built Node.js application, starting the API server on port 3000.
   