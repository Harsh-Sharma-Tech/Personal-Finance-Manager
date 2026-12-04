package com.moneta.backend.controller;

import com.moneta.backend.dto.DebtDtos.CreateDebtRequest;
import com.moneta.backend.dto.DebtDtos.DebtListResponse;
import com.moneta.backend.dto.DebtDtos.DebtResponse;
import com.moneta.backend.dto.DebtDtos.SettleDebtRequest;
import com.moneta.backend.service.FriendDebtService;
import com.moneta.backend.service.UserService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/debts")
public class FriendDebtController {

    private final FriendDebtService friendDebtService;
    private final UserService userService;

    public FriendDebtController(FriendDebtService friendDebtService, UserService userService) {
        this.friendDebtService = friendDebtService;
        this.userService = userService;
    }

    @GetMapping
    public ResponseEntity<DebtListResponse> listDebts() {
        return ResponseEntity.ok(friendDebtService.listDebts(userService.getCurrentUser()));
    }

    @PostMapping
    public ResponseEntity<DebtResponse> createDebt(@Valid @RequestBody CreateDebtRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
            .body(friendDebtService.createDebt(userService.getCurrentUser(), request));
    }

    @PostMapping("/{id}/settle")
    public ResponseEntity<DebtResponse> settleDebt(
        @PathVariable Long id,
        @Valid @RequestBody(required = false) SettleDebtRequest request
    ) {
        return ResponseEntity.ok(friendDebtService.settleDebt(userService.getCurrentUser(), id, request));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteDebt(@PathVariable Long id) {
        friendDebtService.deleteDebt(userService.getCurrentUser(), id);
        return ResponseEntity.noContent().build();
    }
}
