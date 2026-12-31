package in.nnmart.expense;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

@RestController
@RequestMapping("/api/expense-categories")
public class ExpenseCategoryController {

    private final ExpenseCategoryRepository categories;

    public ExpenseCategoryController(ExpenseCategoryRepository categories) {
        this.categories = categories;
    }

    @GetMapping
    public List<CategoryResponse> list() {
        return categories.findByActiveTrueOrderByIdAsc().stream()
            .map(CategoryResponse::from)
            .toList();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public CategoryResponse create(@Valid @RequestBody CategoryRequest request) {
        String name = request.name().trim();
        ensureNameAvailable(name, null);
        return CategoryResponse.from(categories.save(new ExpenseCategory(name)));
    }

    @PutMapping("/{id}")
    public CategoryResponse rename(@PathVariable("id") Long id, @Valid @RequestBody CategoryRequest request) {
        ExpenseCategory category = find(id);
        String name = request.name().trim();
        ensureNameAvailable(name, id);
        category.setName(name);
        return CategoryResponse.from(categories.save(category));
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deactivate(@PathVariable("id") Long id) {
        ExpenseCategory category = find(id);
        category.setActive(false);
        categories.save(category);
    }

    private ExpenseCategory find(Long id) {
        return categories.findById(id)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Category not found"));
    }

    private void ensureNameAvailable(String name, Long currentId) {
        categories.findByNameIgnoreCase(name).ifPresent(existing -> {
            if (!existing.getId().equals(currentId)) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "A category with this name already exists");
            }
        });
    }

    public record CategoryRequest(
        @NotBlank(message = "Category name is required")
        @Size(max = 80, message = "Category name is too long")
        String name) {
    }

    public record CategoryResponse(Long id, String name, boolean active) {

        static CategoryResponse from(ExpenseCategory category) {
            return new CategoryResponse(category.getId(), category.getName(), category.isActive());
        }
    }
}
