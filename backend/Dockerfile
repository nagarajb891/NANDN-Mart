# Build stage: compile the Spring Boot jar with Maven
FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /app
COPY pom.xml .
RUN mvn -q -B dependency:go-offline
COPY src ./src
RUN mvn -q -B package -DskipTests

# Runtime stage: only the JRE and the jar
FROM eclipse-temurin:21-jre
WORKDIR /app
COPY --from=build /app/target/*.jar app.jar
RUN mkdir -p /data/invoices
ENV INVOICE_STORAGE_PATH=/data/invoices
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "/app/app.jar"]
