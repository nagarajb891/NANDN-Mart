package in.nnmart.category;

import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import in.nnmart.product.ProductRepository;

@Service
public class CategoryService {
    private static final List<String> LEGACY_CATEGORIES = List.of(
        "Beverages", "Dry Fruits & Nuts", "Flours", "Ghee", "Honey",
        "Spice Powders & Masala Blends", "Millets & Millet Products",
        "Edible Oils", "Pickles", "Pulses & Dals", "Rava & Semolina",
        "Rice & Rice Products", "Ready-to-Eat Snacks", "Salt", "Seeds",
        "Whole Spices & Seasonings", "Jaggery, Sugar & Sweeteners",
        "Coconut Products", "Healthy Snacks", "Packaged Foods",
        "Papad & Fryums", "Food Colours & Additives", "Baking & Cooking Essentials"
    );

    private final CategoryRepository categories;
    private final ProductRepository products;

    public CategoryService(CategoryRepository categories, ProductRepository products) {
        this.categories = categories;
        this.products = products;
    }

    @Transactional(readOnly = true)
    public List<CategoryResponse> list(boolean active) {
        return (active ? categories.findByActiveTrueOrderByNameAsc() : categories.findByActiveFalseOrderByNameAsc())
                .stream().map(CategoryResponse::from).toList();
    }

    @Transactional(readOnly = true)
    public CategoryResponse get(Long id) { return CategoryResponse.from(find(id)); }

    @Transactional
    public CategoryResponse create(CategoryRequest request) {
        String name = clean(request.name());
        ensureNameAvailable(name, null);
        return CategoryResponse.from(categories.save(new Category(name)));
    }

    @Transactional
    public CategoryResponse update(Long id, CategoryRequest request) {
        Category category = find(id);
        String name = clean(request.name());
        ensureNameAvailable(name, id);
        String previousName = category.getName();
        if (!previousName.equals(name)) products.renameCategory(previousName, name);
        category.setName(name);
        return CategoryResponse.from(categories.save(category));
    }

    @Transactional
    public void deactivate(Long id) {
        Category category = find(id);
        if (products.existsByCategoryIgnoreCase(category.getName())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Category is assigned to products. Reassign those products before deactivating it.");
        }
        category.setActive(false);
        categories.save(category);
    }

    @Transactional
    public CategoryResponse activate(Long id) {
        Category category = find(id);
        category.setActive(true);
        return CategoryResponse.from(categories.save(category));
    }

    @Transactional(readOnly = true)
    public String resolveActiveName(String value) {
        String name = clean(value);
        if (name == null) return null;
        return categories.findByNameIgnoreCase(name)
                .filter(Category::isActive)
                .map(Category::getName)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "Select an active category from the category list"));
    }

    @Transactional
    public void seedLegacyCategories() {
        List<String> names = new ArrayList<>(LEGACY_CATEGORIES);
        names.addAll(products.findDistinctCategoryNames());
        Set<String> known = new LinkedHashSet<>();
        categories.findAll().forEach(category -> known.add(category.getName().trim().toLowerCase(Locale.ROOT)));
        for (String raw : names) {
            String name = clean(raw);
            if (name != null && known.add(name.toLowerCase(Locale.ROOT))) {
                categories.save(new Category(name));
            }
        }
    }

    private Category find(Long id) {
        return categories.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Category not found"));
    }

    private void ensureNameAvailable(String name, Long currentId) {
        boolean exists = currentId == null
                ? categories.existsByNameIgnoreCase(name)
                : categories.existsByNameIgnoreCaseAndIdNot(name, currentId);
        if (exists) throw new ResponseStatusException(HttpStatus.CONFLICT, "Category name already exists");
    }

    private static String clean(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }
}
