package com.telecart.platform.money;

/** Supported store currencies and their exact scale (DR-031, RD-C05). */
public enum Currency {
    USD(2),
    KHR(0);

    private final int scale;

    Currency(int scale) {
        this.scale = scale;
    }

    public int scale() {
        return scale;
    }
}
