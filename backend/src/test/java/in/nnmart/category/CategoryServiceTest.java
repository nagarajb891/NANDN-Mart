package in.nnmart.category;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.web.server.ResponseStatusException;
import in.nnmart.product.ProductRepository;

@ExtendWith(MockitoExtension.class)
class CategoryServiceTest {
    @Mock private CategoryRepository categories;
    @Mock private ProductRepository products;
    @InjectMocks private CategoryService service;

    @Test
    void createTrimsNameAndRejectsCaseInsensitiveDuplicate() {
        when(categories.existsByNameIgnoreCase("Snacks")).thenReturn(true);
        assertThrows(ResponseStatusException.class, () -> service.create(new CategoryRequest(" Snacks ")));
        verify(categories, never()).save(org.mockito.ArgumentMatchers.any(Category.class));
    }

    @Test
    void resolveActiveNameReturnsCanonicalDatabaseName() {
        Category category = new Category("Dry Goods");
        when(categories.findByNameIgnoreCase("dry goods")).thenReturn(Optional.of(category));
        assertEquals("Dry Goods", service.resolveActiveName(" dry goods "));
    }

    @Test
    void updateRenamesExistingProductCategoryReferences() {
        Category category = new Category("Old name");
        when(categories.findById(4L)).thenReturn(Optional.of(category));
        when(categories.existsByNameIgnoreCaseAndIdNot("New name", 4L)).thenReturn(false);
        when(categories.save(category)).thenReturn(category);

        CategoryResponse result = service.update(4L, new CategoryRequest("New name"));

        assertEquals("New name", result.name());
        verify(products).renameCategory("Old name", "New name");
    }

    @Test
    void deactivationIsBlockedWhileProductsUseCategory() {
        Category category = new Category("Used category");
        when(categories.findById(9L)).thenReturn(Optional.of(category));
        when(products.existsByCategoryIgnoreCase("Used category")).thenReturn(true);

        assertThrows(ResponseStatusException.class, () -> service.deactivate(9L));
        verify(categories, never()).save(category);
    }
}
