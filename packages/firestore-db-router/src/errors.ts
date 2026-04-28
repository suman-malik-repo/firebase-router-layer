export class FirestoreRouterError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "FirestoreRouterError";
  }
}

export class ConfigValidationError extends FirestoreRouterError {
  constructor(message: string) {
    super(message);
    this.name = "ConfigValidationError";
  }
}

export class PathValidationError extends FirestoreRouterError {
  constructor(message: string) {
    super(message);
    this.name = "PathValidationError";
  }
}

export class DatabaseNotFoundError extends FirestoreRouterError {
  constructor(message: string) {
    super(message);
    this.name = "DatabaseNotFoundError";
  }
}
