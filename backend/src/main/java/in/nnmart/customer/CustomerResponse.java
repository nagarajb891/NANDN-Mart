package in.nnmart.customer;

import java.math.BigDecimal;

public record CustomerResponse(
        Long id,
        String name,
        String phone,
        String email,
        String gstin,
        String customerType,
        String address,
        String city,
        String state,
        String pincode,
        BigDecimal creditLimit,
        boolean active,
        BigDecimal outstandingBalance
) {
    public static CustomerResponse from(Customer customer, BigDecimal outstandingBalance) {
        return new CustomerResponse(
                customer.getId(),
                customer.getName(),
                customer.getPhone(),
                customer.getEmail(),
                customer.getGstin(),
                customer.getCustomerType(),
                customer.getAddress(),
                customer.getCity(),
                customer.getState(),
                customer.getPincode(),
                customer.getCreditLimit(),
                customer.isActive(),
                outstandingBalance
        );
    }
}
