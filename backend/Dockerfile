FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src

COPY FaceRecognition.sln ./
COPY FaceRecognition.Domain/FaceRecognition.Domain.csproj FaceRecognition.Domain/
COPY FaceRecognition.Application/FaceRecognition.Application.csproj FaceRecognition.Application/
COPY FaceRecognition.Infrastructure/FaceRecognition.Infrastructure.csproj FaceRecognition.Infrastructure/
COPY FaceRecognition.API/FaceRecognition.API.csproj FaceRecognition.API/
RUN dotnet restore FaceRecognition.sln

COPY . .
RUN dotnet publish FaceRecognition.API/FaceRecognition.API.csproj -c Release -o /app/publish --no-restore

FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS runtime
WORKDIR /app
COPY --from=build /app/publish .
EXPOSE 8080
ENV ASPNETCORE_URLS=http://+:8080
ENTRYPOINT ["dotnet", "FaceRecognition.API.dll"]
