// An expected refusal, with the plain sentence the visitor sees.
export class Halt extends Error { constructor(status, message) { super(message); this.status = status; } }
