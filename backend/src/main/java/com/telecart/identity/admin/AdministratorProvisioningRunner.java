package com.telecart.identity.admin;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.stereotype.Component;

import java.io.BufferedReader;
import java.io.Console;
import java.io.IOException;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;

/**
 * Operator command: {@code scripts/dev.sh provision-admin <username>} runs the application with
 * {@code telecart.admin-provisioning.username} set and no web server. The password is read from
 * the console without echo (or from standard input when piped), never from a command-line
 * argument or environment variable, and is never logged.
 */
@Component
@ConditionalOnProperty(prefix = "telecart.admin-provisioning", name = "username")
public class AdministratorProvisioningRunner implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(AdministratorProvisioningRunner.class);

    private final AdministratorProvisioning provisioning;
    private final ConfigurableApplicationContext context;
    private final String username;
    private final String displayName;

    public AdministratorProvisioningRunner(AdministratorProvisioning provisioning, ConfigurableApplicationContext context,
                                           org.springframework.core.env.Environment environment) {
        this.provisioning = provisioning;
        this.context = context;
        this.username = environment.getRequiredProperty("telecart.admin-provisioning.username");
        this.displayName = environment.getProperty("telecart.admin-provisioning.display-name", username);
    }

    @Override
    public void run(ApplicationArguments args) throws IOException {
        char[] password = null;
        char[] confirmation = null;
        int exit = 1;
        try {
            Console console = System.console();
            if (console != null) {
                password = console.readPassword("New administrator password for %s: ", username);
                confirmation = console.readPassword("Repeat the password: ");
            } else {
                BufferedReader reader = new BufferedReader(new InputStreamReader(System.in, StandardCharsets.UTF_8));
                String first = reader.readLine();
                String second = reader.readLine();
                password = first == null ? null : first.toCharArray();
                confirmation = second == null ? null : second.toCharArray();
            }
            if (password == null || confirmation == null || !Arrays.equals(password, confirmation)) {
                log.error("Administrator not provisioned: the passwords were missing or did not match");
            } else {
                provisioning.provision(username, displayName, password);
                log.info("Administrator '{}' provisioned. MFA enrolment is required at first sign-in.", username);
                exit = 0;
            }
        } catch (IllegalArgumentException e) {
            log.error("Administrator not provisioned: {}", e.getMessage());
        } finally {
            if (password != null) {
                Arrays.fill(password, '\0');
            }
            if (confirmation != null) {
                Arrays.fill(confirmation, '\0');
            }
        }
        int code = exit;
        System.exit(org.springframework.boot.SpringApplication.exit(context, () -> code));
    }
}
