package com.moneta.backend.repository;

import com.moneta.backend.model.FriendDebt;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface FriendDebtRepository extends JpaRepository<FriendDebt, Long> {

    @Query("SELECT d FROM FriendDebt d LEFT JOIN FETCH d.account WHERE d.user.id = :userId ORDER BY d.settled ASC, d.createdAt DESC")
    List<FriendDebt> findAllByUserIdWithAccount(@Param("userId") Long userId);

    Optional<FriendDebt> findByIdAndUserId(Long id, Long userId);
}
