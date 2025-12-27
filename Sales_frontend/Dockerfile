# Stage 1 — build
FROM node:20-alpine AS build

WORKDIR /app

# Copy package files and install dependencies
COPY package*.json ./
RUN npm install

# Copy source code
COPY . .

# Optional: set API URL at build time
ARG VITE_API_URL
ENV VITE_API_URL=${VITE_API_URL}

# Build production
RUN npm run build

# Stage 2 — serve with nginx
FROM nginx:1.25-alpine

# Remove default static files
RUN rm -rf /usr/share/nginx/html/*

# Copy build from previous stage
COPY --from=build /app/dist /usr/share/nginx/html

# Copy custom Nginx config for SPA routing
COPY default.conf /etc/nginx/conf.d/default.conf

# Expose port
EXPOSE 80

# Start Nginx
CMD ["nginx", "-g", "daemon off;"]
