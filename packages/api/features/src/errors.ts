/** Something the reader asked for doesn't exist, or isn't theirs. The API answers NOT_FOUND. */
export class NotFoundError extends Error {}

/** The request is well-formed but can't be carried out. The API answers BAD_REQUEST. */
export class InvalidInputError extends Error {}
