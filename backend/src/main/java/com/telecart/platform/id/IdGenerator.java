package com.telecart.platform.id;

import java.util.UUID;

/** Generates primary-key identifiers. Never use identifiers as authorization tokens (ADR-008). */
public interface IdGenerator {

    UUID newId();
}
