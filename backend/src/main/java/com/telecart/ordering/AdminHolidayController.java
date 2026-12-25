package com.telecart.ordering;

import com.telecart.identity.RecentAuthentication;
import com.telecart.identity.TeleCartPrincipal;
import com.telecart.platform.idempotency.IdempotencyScope;
import com.telecart.platform.idempotency.IdempotentCommands;
import com.telecart.platform.tenant.TenantTransactions;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

/**
 * Public holiday administration (listPublicHolidays, createPublicHoliday, removePublicHoliday, confirmPublicHolidayYear;
 * RD-V06, OI-101). Administrator session realm (the security configuration admits administrators only); mutations need a
 * recent MFA step-up and an Idempotency-Key and commit with their stored answer; platform scope.
 */
@RestController
@RequestMapping("/api/v1/admin")
public class AdminHolidayController {

    private final TenantTransactions tenants;
    private final RecentAuthentication principals;
    private final IdempotentCommands idempotent;
    private final AdminHolidays holidays;

    public AdminHolidayController(TenantTransactions tenants, RecentAuthentication principals, IdempotentCommands idempotent,
                                  AdminHolidays holidays) {
        this.tenants = tenants;
        this.principals = principals;
        this.idempotent = idempotent;
        this.holidays = holidays;
    }

    @GetMapping("/public-holidays")
    ResponseEntity<AdminHolidays.PublicHolidayCalendar> list(@RequestParam(required = false) Integer year) {
        principals.current();
        int y = AdminHolidays.year(year);
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(tenants.inPlatformScope(() -> holidays.calendar(y)));
    }

    @PostMapping("/public-holidays")
    ResponseEntity<AdminHolidays.PublicHolidayCalendar> create(@RequestHeader(value = "Idempotency-Key", required = false) String key,
                                                               @RequestBody(required = false) AdminHolidays.PublicHolidayCreate body) {
        TeleCartPrincipal admin = principals.require();
        AdminHolidays.PublicHolidayCreate b = body == null ? new AdminHolidays.PublicHolidayCreate(null, null, null, null) : body;
        return command(admin, key, "createPublicHoliday", b, HttpStatus.CREATED, () -> holidays.create(admin.accountId(), b));
    }

    @PostMapping("/public-holidays/{holidayId}/removal")
    ResponseEntity<AdminHolidays.PublicHolidayCalendar> remove(@PathVariable UUID holidayId,
                                                               @RequestHeader(value = "Idempotency-Key", required = false) String key,
                                                               @RequestBody(required = false) AdminHolidays.PublicHolidayRemoval body) {
        TeleCartPrincipal admin = principals.require();
        AdminHolidays.PublicHolidayRemoval b = body == null ? new AdminHolidays.PublicHolidayRemoval(null) : body;
        return command(admin, key, "removePublicHoliday:" + holidayId, b, HttpStatus.OK, () -> holidays.remove(admin.accountId(), holidayId, b));
    }

    @PutMapping("/public-holiday-years/{year}")
    ResponseEntity<AdminHolidays.PublicHolidayCalendar> confirmYear(@PathVariable Integer year,
                                                                    @RequestHeader(value = "Idempotency-Key", required = false) String key,
                                                                    @RequestBody(required = false) AdminHolidays.PublicHolidayYearUpdate body) {
        TeleCartPrincipal admin = principals.require();
        int y = AdminHolidays.year(year);
        AdminHolidays.PublicHolidayYearUpdate b = body == null ? new AdminHolidays.PublicHolidayYearUpdate(null, null) : body;
        return command(admin, key, "confirmPublicHolidayYear:" + y, b, HttpStatus.OK, () -> holidays.confirmYear(admin.accountId(), y, b));
    }

    private ResponseEntity<AdminHolidays.PublicHolidayCalendar> command(TeleCartPrincipal admin, String key, String operation, Object body,
                                                                        HttpStatus status,
                                                                        java.util.function.Supplier<AdminHolidays.PublicHolidayCalendar> work) {
        return idempotent.executeAtomically(IdempotencyScope.ADMIN, admin.accountId(), key, operation, body,
                AdminHolidays.PublicHolidayCalendar.class, () -> { },
                completion -> ResponseEntity.status(status).cacheControl(CacheControl.noStore()).body(tenants.inPlatformScope(() -> {
                    AdminHolidays.PublicHolidayCalendar view = work.get();
                    completion.complete(status.value(), view, null);
                    return view;
                })));
    }
}
