package in.nnmart.supplier;

public record SupplierResponse(
        Long id,
        String name,
        String contactPerson,
        String phone,
        String email,
        String gstin,
        String address,
        boolean active
) {

    public static SupplierResponse from(Supplier supplier) {
        return new SupplierResponse(
                supplier.getId(),
                supplier.getName(),
                supplier.getContactPerson(),
                supplier.getPhone(),
                supplier.getEmail(),
                supplier.getGstin(),
                supplier.getAddress(),
                supplier.isActive()
        );
    }
}
