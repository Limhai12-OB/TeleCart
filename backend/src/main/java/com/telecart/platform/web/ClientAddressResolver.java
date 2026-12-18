package com.telecart.platform.web;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Set;

/**
 * Client address for throttling. {@code X-Forwarded-For} is honoured only when the direct peer
 * is an explicitly configured trusted proxy (TD-002 TB3); otherwise the header is ignored.
 */
@Component
public class ClientAddressResolver {

    private final Set<String> trustedProxies;

    public ClientAddressResolver(@Value("${telecart.security.trusted-proxies:}") List<String> trustedProxies) {
        this.trustedProxies = Set.copyOf(trustedProxies.stream().map(String::trim).filter(s -> !s.isEmpty()).toList());
    }

    public String clientAddress(HttpServletRequest request) {
        String peer = request.getRemoteAddr();
        if (trustedProxies.contains(peer)) {
            String forwarded = request.getHeader("X-Forwarded-For");
            if (forwarded != null && !forwarded.isBlank()) {
                String[] hops = forwarded.split(",");
                return hops[hops.length - 1].trim();
            }
        }
        return peer;
    }

    /** Coarse network prefix (IPv4 /24, IPv6 /56-ish) so carrier NAT does not single out one address. */
    public static String networkPrefix(String address) {
        if (address.contains(":")) {
            String[] groups = address.split(":");
            return String.join(":", java.util.Arrays.copyOf(groups, Math.min(groups.length, 4)));
        }
        int last = address.lastIndexOf('.');
        return last > 0 ? address.substring(0, last) : address;
    }
}
