package com.seatflow.library_backend;

import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

@Component
public class PasswordConfig {

    private final BCryptPasswordEncoder encoder = new BCryptPasswordEncoder();

    public PasswordEncoder encoder() {
        return encoder;
    }
}
