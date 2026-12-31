interface LoggableError {
  message?: unknown;
  code?: unknown;
}

export function logApiError(operation: string, error: unknown) {
  const details = isLoggableError(error) ? error : {};
  console.error(
    JSON.stringify({
      level: "error",
      service: "brainstorm-next",
      operation,
      code: typeof details.code === "string" ? details.code : undefined,
      message: typeof details.message === "string" ? details.message : "Unknown error",
    })
  );
}

function isLoggableError(error: unknown): error is LoggableError {
  return typeof error === "object" && error !== null;
}
