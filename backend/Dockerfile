# TeleCart backend image (local Compose "full" profile; no production deployment in IM0).
FROM eclipse-temurin:21-jdk-noble AS build
# unzip lets the Maven Wrapper use the .zip distribution whose SHA-256 is pinned
# (without unzip it silently switches to .tar.gz and checksum verification fails).
RUN apt-get update && apt-get install -y --no-install-recommends unzip && rm -rf /var/lib/apt/lists/*
WORKDIR /src
COPY .mvn/ .mvn/
COPY mvnw pom.xml ./
RUN --mount=type=cache,target=/root/.m2 ./mvnw -B -q dependency:go-offline
COPY src/ src/
RUN --mount=type=cache,target=/root/.m2 ./mvnw -B -q -DskipTests package

FROM eclipse-temurin:21-jre-noble
RUN groupadd --system telecart && useradd --system --gid telecart --no-create-home telecart \
    && mkdir -p /var/lib/telecart/storage && chown telecart:telecart /var/lib/telecart/storage \
    && chmod 700 /var/lib/telecart/storage
WORKDIR /app
COPY --from=build /src/target/telecart-backend.jar app.jar
USER telecart
ENV JAVA_TOOL_OPTIONS="-XX:MaxRAMPercentage=75 -Duser.timezone=UTC"
EXPOSE 8080 8081
HEALTHCHECK --interval=10s --timeout=3s --start-period=40s --retries=6 \
  CMD curl -fsS http://127.0.0.1:8081/actuator/health/readiness || exit 1
ENTRYPOINT ["java", "-jar", "/app/app.jar"]
