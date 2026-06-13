# Step 1: Build the Vite application
FROM node:18-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .
RUN npm run build

# Step 2: Serve the application using an unprivileged static server
FROM flashspys/nginx-static
COPY --from=build /app/dist /static
EXPOSE 8080
