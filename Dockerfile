FROM denoland/deno:2.1.8

# The port of webServer.ts (SERVER_PORT in libs/engine/config/paths.ts).
EXPOSE 8090

WORKDIR /app

# Prefer not to run as root.
USER deno

COPY --chown=deno:deno . .
# Compile the server so that it doesn't need to be compiled each start.
RUN deno cache webServer.ts

# Same flags as `deno task start`, without --watch.
CMD ["run", "--allow-ffi", "--unstable-ffi", "--allow-net", "--allow-read", "--allow-write", "--allow-env", "--allow-sys", "--allow-run", "webServer.ts"]
