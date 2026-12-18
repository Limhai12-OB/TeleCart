package com.telecart.seller;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.telecart.identity.RecentAuthentication;
import com.telecart.platform.web.Versions;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;
import java.util.UUID;

/** getBusinessProfile / updateBusinessProfile (RD-K03): the signed-in seller's own private profile. */
@RestController
public class BusinessProfileController {

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record BusinessProfileView(String sellerType, String legalName, String tradingName, String registrationNumber,
                                      String businessAddress, String province, boolean complete, boolean registrationRequired,
                                      boolean addressRequired, boolean telegramVerified, boolean phoneVerified, String phoneMasked,
                                      Instant updatedAt, long version) {
    }

    private final BusinessProfiles profiles;
    private final SellerVerificationRepository verifications;
    private final RecentAuthentication principals;

    public BusinessProfileController(BusinessProfiles profiles, SellerVerificationRepository verifications, RecentAuthentication principals) {
        this.profiles = profiles;
        this.verifications = verifications;
        this.principals = principals;
    }

    @GetMapping("/api/v1/seller/business-profile")
    ResponseEntity<BusinessProfileView> get() {
        BusinessProfileView view = view(principals.current().accountId());
        return ResponseEntity.ok().eTag(Versions.etag(view.version())).body(view);
    }

    @PutMapping("/api/v1/seller/business-profile")
    ResponseEntity<BusinessProfileView> put(@RequestHeader(value = "If-Match", required = false) String ifMatch,
                                            @RequestBody BusinessProfiles.Update body) {
        long version = Versions.ifMatch(ifMatch, true);
        UUID seller = principals.current().accountId();
        profiles.save(seller, version, body);
        BusinessProfileView view = view(seller);
        return ResponseEntity.ok().eTag(Versions.etag(view.version())).body(view);
    }

    private BusinessProfileView view(UUID seller) {
        BusinessProfiles.Policy policy = profiles.policy();
        var verification = verifications.find(seller);
        boolean telegram = verification.map(SellerVerificationRecord::telegramVerified).orElse(false);
        boolean phone = verification.map(SellerVerificationRecord::phoneVerified).orElse(false);
        String masked = verification.map(SellerVerificationRecord::phoneMasked).orElse(null);
        return profiles.find(seller)
                .map(p -> new BusinessProfileView(p.sellerType(), p.legalName(), p.tradingName(), p.registrationNumber(),
                        p.businessAddress(), p.province(), profiles.complete(p), policy.registrationRequired(), policy.addressRequired(),
                        telegram, phone, masked, p.updatedAt(), p.version()))
                .orElse(new BusinessProfileView(null, null, null, null, null, null, false, policy.registrationRequired(),
                        policy.addressRequired(), telegram, phone, masked, null, 0));
    }
}
