# A page

Words   keep their  spaces, and so does a block of another language:

```text
let   odd:=1
```

- The dialect is the one of the folder, here S0. A list may hold a block:

  ~~~lyren
  let pick :=
    | (ready : bool) -> match ready with
      | true -> 1
      | false -> 2
  ~~~

- A word names another dialect:

  ```lyren full
  let   main := | () -> 1
  let wide:=combine first_value second_value third_value fourth_value fifth_value sixth
  ```

- Or it leaves the block alone:

  ```lyren verbatim
  let   odd:=1
  ```

Steps without their function are laid out as well:

```lyren
let a := 1;
let next := a + 1;
a + next
```

```lyren
    let a := 1
    let next := a + 1
    a + next
```

````text
```lyren
let   odd:=1
```
````

```lyren
let open:=1
